// Standalone command-line probe. Only run on generated fixtures from run.mjs.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <QuartzCore/CAMediaTiming.h>

static void check(BOOL ok, NSString *message) {
    if (!ok) {
        fprintf(stderr, "Metal probe: %s\n", message.UTF8String);
        exit(1);
    }
}

static id<MTLTexture> texture(id<MTLDevice> device, NSUInteger n, BOOL input) {
    MTLPixelFormat format = input ? MTLPixelFormatRGBA32Float : MTLPixelFormatRGBA8Uint;
    MTLTextureDescriptor *desc = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format
                                          width:n height:n mipmapped:NO];
    desc.usage = input ? MTLTextureUsageShaderRead : MTLTextureUsageShaderWrite;
    desc.storageMode = MTLStorageModeShared;
    id<MTLTexture> t = [device newTextureWithDescriptor:desc];
    check(t != nil, @"Cannot allocate shared texture");
    return t;
}

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        check(argc == 6, @"Expected shader, fixture, size, batch count and sample count");
        NSError *error = nil;
        NSString *shader = [NSString stringWithContentsOfFile:@(argv[1]) encoding:NSUTF8StringEncoding error:&error];
        check(shader != nil, error.localizedDescription);
        NSData *position = [NSData dataWithContentsOfFile:@(argv[2]) options:0 error:&error];
        check(position != nil, error.localizedDescription);
        int n = atoi(argv[3]), batch = atoi(argv[4]), samples = atoi(argv[5]);
        check(n >= 2 && n <= 513 && position.length == (NSUInteger)n*n*16, @"Wrong position map size");
        check(batch >= 1 && batch <= 64 && samples >= 0 && samples <= 200, @"Count out of range");
        MTLRegion area = MTLRegionMake2D(0, 0, n, n);
        NSMutableData *out = [NSMutableData dataWithLength:n*n*4];
        double begin = CACurrentMediaTime();
        id<MTLDevice> device = MTLCreateSystemDefaultDevice();
        check(device != nil && device.hasUnifiedMemory, @"Requires a unified memory Metal device");
        id<MTLCommandQueue> queue = [device newCommandQueue];
        id<MTLLibrary> library = [device newLibraryWithSource:shader options:nil error:&error];
        check(library != nil, error.localizedDescription);
        id<MTLFunction> fn = [library newFunctionWithName:@"horizon"];
        check(queue && fn, @"Missing command queue or compute function");
        id<MTLComputePipelineState> pipeline = [device newComputePipelineStateWithFunction:fn error:&error];
        check(pipeline != nil, error.localizedDescription);
        id<MTLTexture> input = texture(device, n, YES);
        NSMutableArray<id<MTLTexture>> *lights = [NSMutableArray array];
        for (int i = 0; i < batch; ++i) [lights addObject:texture(device, n, NO)];
        double setup = (CACurrentMediaTime() - begin) * 1000;

        NSArray *modes = @[@"resident", @"uploaded", @"roundTrip", @"batch"];
        NSMutableDictionary *times = [NSMutableDictionary dictionary];
        for (NSString *mode in modes) times[mode] = [NSMutableArray array];
        times[@"gpuBatch"] = [NSMutableArray array];
        void (^read)(int) = ^(int index) {
            [lights[index] getBytes:out.mutableBytes bytesPerRow:n*4 fromRegion:area mipmapLevel:0];
        };
        // One queue drain per sample. Batched jobs have independent destinations.
        void (^run)(int, BOOL) = ^(int mode, BOOL measure) {
            @autoreleasepool {
                int count = mode == 3 ? batch : 1;
                double start = CACurrentMediaTime();
                if (mode == 1 || mode == 2)
                    [input replaceRegion:area mipmapLevel:0 withBytes:position.bytes bytesPerRow:n*16];
                id<MTLCommandBuffer> cmd = [queue commandBuffer];
                id<MTLComputeCommandEncoder> enc = [cmd computeCommandEncoder];
                [enc setComputePipelineState:pipeline];
                [enc setTexture:input atIndex:0];
                for (int i = 0; i < count; ++i) {
                    [enc setTexture:lights[i] atIndex:1];
                    [enc dispatchThreadgroups:MTLSizeMake((n+7)/8, (n+7)/8, 1)
                        threadsPerThreadgroup:MTLSizeMake(8, 8, 1)];
                }
                [enc endEncoding];
                [cmd commit];
                [cmd waitUntilCompleted];
                check(cmd.status == MTLCommandBufferStatusCompleted, cmd.error.localizedDescription ?: @"Command failed");
                if (mode == 2) read(0);
                if (!measure) return;
                [times[modes[mode]] addObject:@((CACurrentMediaTime() - start) * 1000 / count)];
                if (mode == 3 && cmd.GPUEndTime > cmd.GPUStartTime && cmd.GPUStartTime > 0)
                    [times[@"gpuBatch"] addObject:@((cmd.GPUEndTime - cmd.GPUStartTime) * 1000 / count)];
            }
        };
        begin = CACurrentMediaTime();
        run(2, NO);
        double first = (CACurrentMediaTime() - begin) * 1000;
        NSData *initial = [out copy];
        for (int i = samples ? -6 : -1; i < samples; ++i)
            for (int j = 0; j < 4; ++j) run((i+j+8)%4, i >= 0);
        for (int i = 0; i < batch; ++i) {
            read(i);
            check([initial isEqualToData:out], @"Batched output differs from first dispatch");
        }
        NSDictionary *result = @{
            @"device": @{@"name":device.name, @"shared":@(device.hasUnifiedMemory),
                         @"raytracingAPI":@(device.supportsRaytracing),
                         @"recommendedWorkingSetBytes":@(device.recommendedMaxWorkingSetSize)},
            @"setup":@(setup), @"first":@(first), @"times":times,
            @"rgba":[initial base64EncodedStringWithOptions:0],
        };
        NSData *json = [NSJSONSerialization dataWithJSONObject:result options:0 error:&error];
        check(json != nil, error.localizedDescription);
        [[NSFileHandle fileHandleWithStandardOutput] writeData:json];
    }
    return 0;
}
